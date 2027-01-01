require 'cgi'
require 'json'

module SpecsReport
  module Leaf
    NAME = %r{<span class="\w+_spec_name">([^<]*)</span>}
    DURATION = %r{<span class=['"]duration['"]>([\d.]+)s</span>}
    MESSAGE = %r{<div class="message"><pre>(.*?)</pre></div>}m
    BACKTRACE = %r{<div class="backtrace"><pre>(.*?)</pre></div>}m
    STATUS = { 'passed' => 'passed', 'failed' => 'failed', 'pending_fixed' => 'failed',
               'not_implemented' => 'pending' }.freeze
    SUFFIX = / \((?:FAILED - \d+|PENDING: .*)\)\z/
    REASON = / \(PENDING: (.*)\)\z/
    EXPECTED = /^\s*expected: (.*?)\n\s*got: /m
    EMPTY_LINE = /\n\s*\n(?!(?:(?!expected:)[\s\S])*?(?:\(compared using|Diff:))/
    ACTUAL_END = /\n\s*(?:\(compared using|Diff:|# \S+:\d+)|#{EMPTY_LINE}|\z/
    ACTUAL = /^\s*got: (.*?)(?=#{ACTUAL_END})/m
    LOCATION = /\A.+?:\d+/
    GEM = %r{/gems/|/lib/ruby/}
    ANSI = /\e\[[\d;]*m/

    module_function

    def leaf(status, body, example)
      text = CGI.unescapeHTML(body[NAME, 1])
      status, seconds, error, message = example ? from_json(example) : from_html(status, body, text)
      error = plain(error)
      message = plain(message)
      node = { 'type' => 'example', 'name' => text.sub(SUFFIX, ''), 'status' => status, 'seconds' => seconds }
      return node if error.to_s.empty?

      node = node.merge('error' => error)
      status == 'failed' ? node.merge(values(message.to_s)) : node
    end

    def own_path(node, file, path)
      file = file&.delete_prefix('./')
      file && file != path ? node.merge('path' => file) : node
    end

    def plain(text)
      text&.gsub(ANSI, '')
    end

    def values(message)
      { 'expected' => EXPECTED, 'actual' => ACTUAL }.filter_map do |key, label|
        found = message[label, 1]
        [key, found.strip] if found
      end.to_h
    end

    def from_json(example)
      failure = example['exception'] || {}
      error = case example['status']
              when 'failed' then failure_text(failure['message'], failure['backtrace'])
              when 'pending' then example['pending_message']
              end
      [example['status'], example['run_time'], error, failure['message']]
    end

    def from_html(status, body, text)
      status = STATUS.fetch(status, status)
      seconds = body[DURATION, 1].to_f
      message = CGI.unescapeHTML(body[MESSAGE, 1].to_s)
      error = case status
              when 'failed' then failure_text(message, html_lines(body))
              when 'pending' then text[REASON, 1]
              end
      [status, seconds, error, message]
    end

    def html_lines(body)
      CGI.unescapeHTML(body[BACKTRACE, 1].to_s).split("\n")
    end

    def failure_text(message, backtrace)
      [message, location(Array(backtrace))].compact.reject(&:empty?).join("\n")
    end

    def location(lines)
      line = lines.filter_map { |l| l[LOCATION] }.find { |path| !path.match?(GEM) }
      "# #{line.delete_prefix("#{Dir.pwd}/")}" if line
    end
  end
end
