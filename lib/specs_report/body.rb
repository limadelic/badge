require_relative 'index'

module SpecsReport
  class Body
    def initialize(root)
      @root = root
      @indexes = {}
    end

    def example(file, line)
      index(file)&.example(line) if file
    end

    private

    def index(file)
      @indexes[file] ||= Index.new(File.binread(File.join(@root, file)))
    rescue SystemCallError
      nil
    end
  end
end
