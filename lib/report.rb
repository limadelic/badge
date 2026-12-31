require 'json'

module Report
  class Error < StandardError; end

  module_function

  def read(path)
    json = JSON.parse(File.read(path))
    raise Error, "not a json object: #{path}" unless json.is_a?(Hash)

    json
  rescue Errno::ENOENT
    raise Error, "no such file: #{path}"
  rescue SystemCallError
    raise Error, "cannot read: #{path}"
  rescue JSON::ParserError
    raise Error, "bad json: #{path}"
  end

  def dig(json, path, *keys)
    value = keys.reduce(json) { |node, key| node.is_a?(Hash) ? node[key] : nil }
    raise Error, "missing #{keys.last} in #{path}" if value.nil?

    value
  end
end
