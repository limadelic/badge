require 'cgi'
require 'json'
require_relative 'dirs'

module Folders
  module Specs
    GROUP = /<div id="div_group_(\d+)"[^>]*>\s*<dl style="margin-left: (\d+)px;">/
    EXAMPLE = %r{<dd class="example \w+">\s*<span class="\w+_spec_name">([^<]*)</span>}
    TOKEN = Regexp.union(GROUP, EXAMPLE)
    ANSI = /\e\[[\d;]*m/
    OUTSIDE = 'error outside of examples'.freeze

    module_function

    def folders(html, json)
      rows = rows(html, json)
      return unless rows

      dirs = dirs(rows)
      rows.to_h { |top, row| [top, summary(row, dirs[top])] }
    end

    def dirs(rows)
      lists = rows.transform_values { |row| Dirs.of(file_of(row.first.last)) }
      start = Dirs.start(lists.values, 'spec')
      lists.to_h { |top, dirs| [top, [*dirs.drop(start.length), top]] }
    end

    def rows(html, json)
      examples = examples(json)
      shown = shown(html)
      return unless examples && sure?(shown, examples)

      shown.zip(examples).group_by { |(top, _), _| top }
    end

    def summary(rows, dirs)
      { 'dirs' => dirs, 'red' => rows.any? { |_, example| example['status'] != 'passed' }, 'count' => rows.length }
    end

    def examples(json)
      data = JSON.parse(json)
      return unless data.is_a?(Hash) && data['summary'].is_a?(Hash)

      errors = data['summary']['errors_outside_of_examples_count']
      data['examples'] if errors.is_a?(Integer) && errors.zero? && data['examples'].is_a?(Array)
    rescue JSON::ParserError
      nil
    end

    def errors(json)
      data = JSON.parse(json)
      return [] unless data.is_a?(Hash)

      messages = Array(data['messages']).map { |m| m.to_s.gsub(ANSI, '').strip }
      Array.new(outside_count(data['summary'])) { |i| messages[i].to_s.empty? ? OUTSIDE : messages[i] }
    rescue JSON::ParserError
      []
    end

    def outside_count(summary)
      count = summary.is_a?(Hash) ? summary['errors_outside_of_examples_count'] : nil
      count.is_a?(Integer) && count.positive? ? count : 0
    end

    def shown(html)
      top = nil
      html.scan(TOKEN).filter_map do |id, margin, text|
        top = "div_group_#{id}" if margin == '0'
        [top, CGI.unescapeHTML(text)] if text
      end
    end

    def sure?(shown, examples)
      shown.length == examples.length &&
        shown.zip(examples).all? { |(_, text), example| text == expected(example) }
    end

    def expected(example)
      return example['description'] unless example['status'] == 'pending'

      "#{example['description']} (PENDING: #{example['pending_message']})"
    end

    def file_of(example)
      example['id'].split('[').first
    end
  end
end
