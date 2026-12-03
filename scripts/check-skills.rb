require "yaml"
require "pathname"

ALLOWED = %w[name description license compatibility metadata allowed-tools].freeze

def validate_skill(path)
  raw = File.read(path, encoding: "UTF-8")
  match = raw.match(/\A---\r?\n(.*?)\r?\n---\r?\n/m)
  raise "#{path}: missing frontmatter" unless match
  data = YAML.safe_load(match[1], permitted_classes: [], permitted_symbols: [], aliases: false)
  raise "#{path}: expected mapping" unless data.is_a?(Hash)
  unknown = data.keys - ALLOWED
  raise "#{path}: unsupported keys #{unknown.inspect}" unless unknown.empty?
  name = data["name"]
  raise "#{path}: invalid name" unless name.is_a?(String) && name.length.between?(1,64) && name.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/) && name == File.basename(File.dirname(path))
  description = data["description"]
  raise "#{path}: invalid description" unless description.is_a?(String) && !description.strip.empty? && description.length <= 1024
  %w[license compatibility allowed-tools].each do |key|
    next unless data.key?(key)
    raise "#{path}: invalid #{key}" unless data[key].is_a?(String) && !data[key].strip.empty?
  end
  raise "#{path}: compatibility too long" if data.fetch("compatibility","").length > 500
  if data.key?("metadata")
    metadata = data["metadata"]
    raise "#{path}: metadata must be string to string" unless metadata.is_a?(Hash) && metadata.all? { |k,v| k.is_a?(String) && v.is_a?(String) }
  end
  puts "Skill metadata OK #{path}"
end

if __FILE__ == $PROGRAM_NAME
  root = File.expand_path("..", __dir__)
  files = Dir.glob(File.join(root,"skills","*","SKILL.md")).sort
  abort "No skills found" if files.empty?
  files.each { |p| validate_skill(p) }
end
