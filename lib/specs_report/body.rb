require_relative 'index'
require_relative 'plain'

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

      @indexes[file] ||= prism? ? Index.new(source) : Plain.new(source)
    rescue SystemCallError
      nil
    end

    def prism?
      require 'prism'
      true
    rescue LoadError
      false
    end

    def inside(file)
      path = File.realpath(File.expand_path(file, @root))
      path if path.start_with?(File.join(File.realpath(@root), ''))
    end
  end
end
