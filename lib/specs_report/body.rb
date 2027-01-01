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

    def readable?(file)
      !index(file).nil? if file
    end

    private

    def index(file)
      path = inside(file)
      return unless path

      source = File.binread(path).force_encoding('UTF-8')
      return unless source.valid_encoding?

      require 'prism'
      @indexes[file] ||= Index.new(source)
    rescue SystemCallError
      nil
    end

    def inside(file)
      path = File.realpath(File.expand_path(file, @root))
      path if path.start_with?(File.join(File.realpath(@root), ''))
    end
  end
end
