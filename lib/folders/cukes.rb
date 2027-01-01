require 'json'

module Folders
  module Cukes
    SCRIPT = %r{window\.CUCUMBER_MESSAGES = (.*?);?\s*</script>}m
    ESCAPE = /\\\\|\\x3C/

    module_function

    def messages(html)
      text = html[SCRIPT, 1]
      return unless text

      list = JSON.parse(unescape(text))
      list if list.is_a?(Array)
    rescue JSON::ParserError
      nil
    end

    def unescape(text)
      text.gsub(ESCAPE) { |pair| pair == '\\\\' ? pair : '<' }
    end
  end
end
