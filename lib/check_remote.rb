require 'open3'
require 'uri'

class Check
  module Remote
    module_function

    def gh(path, *)
      out, err, status = Open3.capture3('gh', 'api', path, *)
      raise Error, "gh api #{path} failed: #{err.strip}" unless status.success?

      out
    rescue Errno::ENOENT
      raise Error, 'gh not found on PATH'
    end

    def shield(url, version)
      params = { 'url' => url, 'cacheSeconds' => 60, 'v' => version }
      "https://img.shields.io/endpoint?#{URI.encode_www_form(params)}"
    end
  end
end
