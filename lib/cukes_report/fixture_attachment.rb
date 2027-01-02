require 'json'
require_relative 'fixtures'

module CukesReport
  module FixtureAttachment
    MEDIA = 'application/vnd.cukes.fixtures+json'.freeze

    module_function

    def scenario(run, index, pickle)
      own = attached(run['attached'], index[:origin])
      gap = gaps(index, pickle, own || {})
      return {} unless own || gap.any?

      { 'fixtures' => (own || {}).transform_values { |paths| Fixtures.shape(paths) }.merge(gap) }
    end

    def gaps(index, pickle, own)
      uri = pickle['uri']
      tags = pickle.fetch('tags', []).map { |t| t['name'] }
      wanted = (tags & index[:attached].fetch(uri, {}).keys) - own.keys
      return {} if wanted.empty?

      found = Fixtures.of(index[:origin], uri, wanted)
      wanted.to_h { |tag| [tag, found.fetch(tag, [])] }
    end

    def by_uri(runs, origin)
      runs.group_by { |pickle, _, _| pickle['uri'] }.transform_values do |rows|
        rows.filter_map { |_, _, run| attached(run['attached'], origin) }.reduce({}) { |acc, map| join(acc, map) }
      end
    end

    def join(acc, map)
      acc.merge(map) { |_, left, right| (left + right).uniq.sort }
    end

    def attached(list, origin)
      return unless origin

      attachment = list.find { |a| a['mediaType'] == MEDIA }
      map = parse(attachment) if attachment
      map&.transform_values { |paths| Fixtures.tracked(origin, paths) }
    end

    def parse(attachment)
      map = JSON.parse(text(attachment))
      map if map.is_a?(Hash) && map.all? { |_, paths| paths.is_a?(Array) && paths.all?(String) }
    rescue JSON::ParserError
      nil
    end

    def text(attachment)
      body = attachment['body'].to_s
      body = body.unpack1('m') if attachment['contentEncoding'] == 'BASE64'
      body.b.force_encoding('UTF-8').scrub
    end
  end
end
