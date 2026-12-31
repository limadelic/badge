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
      source = File.binread(File.join(@root, file)).force_encoding('UTF-8')
      @indexes[file] ||= Index.new(source) if source.valid_encoding?
    rescue SystemCallError
      nil
    end
  end
end
