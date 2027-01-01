require 'json'

module Report
  class Error < StandardError; end

  module_function

  def parse(path, tool)
    JSON.parse(File.read(path))
  rescue Errno::ENOENT
    raise Error, "no such file: #{path}. Write the #{tool} json report to this path before this step."
  rescue SystemCallError
    raise Error, "cannot read: #{path}. #{give(tool)}"
  rescue JSON::ParserError
    raise Error, "bad json: #{path}. #{give(tool)}"
  end

  def read(path, tool)
    json = parse(path, tool)
    raise Error, "not a json object: #{path}. #{give(tool)}" unless json.is_a?(Hash)

    json
  end

  def dig(json, path, tool, *keys)
    value = keys.reduce(json) { |node, key| node.is_a?(Hash) ? node[key] : nil }
    raise Error, "missing #{keys.last} in #{path}. #{give(tool)}" if value.nil?

    value
  end

  def give(tool)
    "Give the json report of #{tool}."
  end
end
