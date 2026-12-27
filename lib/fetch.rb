require 'net/http'
require 'uri'

module Fetch
  module_function

  def get(url)
    uri = URI(url)
    opts = { use_ssl: uri.scheme == 'https', open_timeout: 10, read_timeout: 10, max_retries: 0 }
    Net::HTTP.start(uri.host, uri.port, **opts) { |http| http.request(Net::HTTP::Get.new(uri)) }
  rescue StandardError
    nil
  end
end
