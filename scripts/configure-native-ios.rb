require "xcodeproj"

root = File.expand_path("..", __dir__)
project_path = File.join(root, "ios", "App", "App.xcodeproj")
source_dir = File.join(root, "ios", "App", "App")

abort("Missing #{project_path}") unless File.exist?(project_path)

project = Xcodeproj::Project.open(project_path)
target = project.targets.find { |candidate| candidate.name == "App" }
abort("The App target was not found in Xcode") unless target

app_group = project.main_group.find_subpath("App", true)

# Copying a Swift file into ios/App/App is not enough: Xcode must also compile
# it in the App target. Add both local plugin files deterministically.
["EpsonPrinterPlugin.swift", "ViewController.swift", "SceneDelegate.swift"].each do |filename|
  absolute_path = File.join(source_dir, filename)
  abort("Missing #{absolute_path}") unless File.exist?(absolute_path)

  reference = project.files.find do |file|
    begin
      File.expand_path(file.real_path.to_s) == absolute_path
    rescue StandardError
      false
    end
  end
  reference ||= app_group.new_file(filename)

  unless target.source_build_phase.files_references.include?(reference)
    target.source_build_phase.add_file_reference(reference, true)
    puts "added #{filename} to App > Compile Sources"
  end
end

# Remove stale duplicate implementations from Compile Sources. They can win
# Objective-C discovery or create duplicate classes even after the files were
# deleted from Finder.
obsolete_names = ["EpsonPrinterPlugin.m", "EpsonPrinterPlugin 2.swift", "EpsonPrinterPlugin 2.m"]
target.source_build_phase.files.each do |build_file|
  reference = build_file.file_ref
  next unless reference && obsolete_names.include?(reference.path)

  build_file.remove_from_project
  puts "removed obsolete #{reference.path} from Compile Sources"
end

# Capacitor creates the visible screen from Main.storyboard. It must instantiate
# our subclass, otherwise capacitorDidLoad() never registers EpsonPrinter.
storyboard_path = File.join(source_dir, "Base.lproj", "Main.storyboard")
if File.exist?(storyboard_path)
  storyboard = File.read(storyboard_path)
  updated = storyboard.gsub(
    /customClass="(?:CAPBridgeViewController|AdsProBridgeViewController|ViewController)"(?: customModule="[^"]+")?(?: customModuleProvider="target")?/,
    'customClass="ViewController" customModule="App" customModuleProvider="target"'
  )
  abort("Could not locate the Capacitor view controller in Main.storyboard") unless updated.include?('customClass="ViewController"')

  File.write(storyboard_path, updated) if updated != storyboard
  puts "configured Main.storyboard to load ViewController"
else
  abort("Missing #{storyboard_path}")
end


project.save
puts "verified EpsonPrinter registration in the App target"