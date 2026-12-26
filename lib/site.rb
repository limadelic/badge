class Site
  def initialize(path)
    @path = path
  end

  def folders
    Dir.children(@path).sort.select { |name| File.directory?(File.join(@path, name)) }
  end
end
