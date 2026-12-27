require 'json'

module Report
  class Error < StandardError; end

  module_function

  def read(path)
    JSON.parse(File.read(path))
  rescue Errno::ENOENT
    raise Error, "no such file: #{path}"
  rescue JSON::ParserError
    raise Error, "bad json: #{path}"
  end

  def dig(json, path, *keys)
    value = json.dig(*keys)
    raise Error, "missing #{keys.last} in #{path}" if value.nil?

    value
  end
end
