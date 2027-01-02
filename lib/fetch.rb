require 'net/http'
require 'uri'

module Fetch
  module_function

  def get(url, pauses = [1, 2])
    res = once(url)
    pauses.each do |pause|
      break unless retry?(res)

      sleep pause
      res = once(url)
    end
    res
  end

  def once(url)
    uri = URI(url)
    opts = { use_ssl: uri.scheme == 'https', open_timeout: 10, read_timeout: 10, max_retries: 0 }
    Net::HTTP.start(uri.host, uri.port, **opts) { |http| http.request(Net::HTTP::Get.new(uri)) }
  rescue StandardError
    nil
  end

  def retry?(res)
    res.nil? || res.code == '429' || res.code.start_with?('5')
  end
end
