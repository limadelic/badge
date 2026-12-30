require 'json'

module Folders
  module Cukes
    SCRIPT = %r{window\.CUCUMBER_MESSAGES = (.*?);?\s*</script>}m
    ESCAPE = /\\\\|\\x3C/

    module_function

    def folders(html)
      messages = messages(html)
      return unless messages

      uris = feature_uris(messages)
      red = red_uris(messages)
      start = start(uris.map { |uri| dirs_of(uri) })
      uris.to_h { |uri| [uri, { 'dirs' => dirs_of(uri).drop(start.length), 'red' => red.include?(uri) }] }
    end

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

    def feature_uris(messages)
      messages.filter_map { |m| m.dig('gherkinDocument', 'uri') if m.dig('gherkinDocument', 'feature') }
    end

    def red_uris(messages)
      uri_of = index(messages, 'pickle', 'id', 'uri')
      pickle_of = index(messages, 'testCase', 'id', 'pickleId')
      case_of = index(messages, 'testCaseStarted', 'id', 'testCaseId')
      failed_runs(messages).map { |id| uri_of[pickle_of[case_of[id]]] }.compact.to_set
    end

    def failed_runs(messages)
      steps = messages.filter_map { |m| m['testStepFinished'] }
      failed = steps.reject { |s| s.dig('testStepResult', 'status') == 'PASSED' }
      failed.map { |s| s['testCaseStartedId'] } - retried_runs(messages)
    end

    def retried_runs(messages)
      finished = messages.filter_map { |m| m['testCaseFinished'] }
      finished.select { |f| f['willBeRetried'] }.map { |f| f['testCaseStartedId'] }
    end

    def index(messages, type, key, value)
      messages.filter_map { |m| [m.dig(type, key), m.dig(type, value)] if m[type] }.to_h
    end

    def dirs_of(uri)
      uri.split('/')[0...-1]
    end

    def start(lists)
      return [] if lists.empty?

      common = lists.reduce { |a, b| shared(a, b) }
      at = common.index('features')
      return common.take(at + 1) if at

      lists.all? { |dirs| dirs.length == common.length } ? common[0...-1] : common
    end

    def shared(left, right)
      left.zip(right).take_while { |x, y| x == y }.map(&:first)
    end
  end
end
