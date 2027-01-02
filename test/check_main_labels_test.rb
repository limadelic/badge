require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'

class CheckMainLabelsTest < Minitest::Test
  include CheckHelpers

  TWO = "cukes=cucumber.json\nspecs=rspec.json".freeze
  README = 'repos/limadelic/badge/readme'.freeze
  JSON_SPECS = JSON.generate(schemaVersion: 1, label: 'specs', message: '5/5', color: 'brightgreen')
  MAIN_SPECS = "#{PAGES}/main/specs/badge.json".freeze

  def linked(*labels)
    labels.map { |label| %(<a href="#{PAGES}/main/#{label}/x.json"><img src="#{CAMO}" alt="#{label}"></a>) }.join
  end

  def pr_specs
    { "#{PAGES}/7/specs/badge.json" => ok(JSON_SPECS), "#{PAGES}/7/specs/badge.svg" => ok(svg('specs: 5/5')) }
  end

  def readme_reads
    reads = []
    env = base(pr_env.merge('LABELS' => "cukes=c.json\nspecs=s.json\nlint=l.json"))
    site = site_with(%w[main 7], svgs: ['7'])
    capture_io { Check.run(env, counted(reads), ->(url) { served(pr_served)[url] }, site) }
    reads
  end

  def counted(reads)
    api = Object.new
    stub(api).call do |path, *|
      reads << path if path == README
      routes(pr_api.merge(README => linked('cukes', 'specs', 'lint'))).fetch(path)
    end
    api
  end

  def pr_run(readme, http)
    api = routes(pr_api.merge(README => readme))
    run_with(base(pr_env.merge('LABELS' => TWO)), api, ->(url) { http[url] }, %w[main 7], svgs: ['7'])
  end

  def test_main_readme_linking_only_cukes_does_not_probe_specs
    assert_equal [0, []], pr_run(linked('cukes'), served(pr_served.merge(pr_specs)))
  end

  def test_main_readme_linking_specs_with_404_is_red
    http = served(pr_served.merge(pr_specs).merge(MAIN_SPECS => bad_status))
    expected = ["The page of main (specs) is not on the site: #{MAIN_SPECS}: HTTP 404"]
    assert_equal [1, expected], pr_run(linked('cukes', 'specs'), http)
  end

  def test_own_prefix_missing_label_is_red
    reason = "The page of PR 7 (specs) is not on the site: #{PAGES}/7/specs/badge.json: no response"
    assert_equal [1, [reason]], pr_run(linked('cukes'), served(pr_served))
  end

  def test_main_run_without_declared_label_is_red
    env = { 'LABELS' => TWO }
    expected = ["The page of main (specs) is not on the site: #{MAIN_SPECS}: HTTP 404"]
    assert_equal [1, expected], check(env:, http: { MAIN_SPECS => bad_status }, svgs: ['main'])
  end

  def test_main_labels_read_the_readme_once
    assert_equal [README, README], readme_reads
  end

  def test_main_run_without_its_prefix_still_judges_all_labels
    env = { 'LABELS' => TWO, 'PREFIXES' => 'gone' }
    expected = ["The page of main (specs) is not on the site: #{MAIN_SPECS}: HTTP 404"]
    assert_equal [1, expected], check(env:, http: { MAIN_SPECS => bad_status }, svgs: ['main'])
  end

  def test_main_readme_that_cannot_be_read_is_red
    api = routes(pr_api).reject { |path, _| path == README }
    assert_equal [1, []], run_with(base(pr_env), api, ->(url) { served(pr_served)[url] }, %w[main 7], svgs: ['7'])
  end
end
