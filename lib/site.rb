require 'fileutils'

class Site
  def self.labels(text)
    text.lines.map(&:strip).reject(&:empty?).map { |line| line.split('=', 2).first }
  end

  def initialize(path)
    @path = path
  end

  def folders
    Dir.children(@path).sort.select { |name| File.directory?(File.join(@path, name)) }
  end

  def svg?(dir, label)
    File.file?(File.join(@path, dir, label, 'badge.svg'))
  end

  def clear(prefixes, labels)
    prefixes.product(labels).each { |prefix, label| FileUtils.rm_rf(File.join(@path, prefix, label)) }
  end
end

if __FILE__ == $PROGRAM_NAME
  case ARGV.first
  when 'clear' then Site.new(ARGV.fetch(1)).clear(ENV.fetch('PREFIXES').split, Site.labels(ENV.fetch('LABELS')))
  end
end
