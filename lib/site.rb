class Site
  def initialize(path)
    @path = path
  end

  def folders
    Dir.children(@path).sort.select { |name| File.directory?(File.join(@path, name)) }
  end

  def svg?(dir, label)
    File.file?(File.join(@path, dir, label, 'badge.svg'))
  end
end
