require 'minitest/autorun'
require 'fileutils'
require 'tmpdir'
require 'prefix'

class PrefixStaleTest < Minitest::Test
  REPO = 'limadelic/badge'.freeze

  def api
    routes = { "repos/#{REPO}/pulls?state=open" => "7\n", "repos/#{REPO}/branches" => "main\nunit\n" }
    ->(path, *_args) { routes.fetch(path) }
  end

  def test_stale_keeps_main_open_pulls_and_live_branches
    assert_equal ['55'], Prefix.stale(%w[55 7 main unit], %w[7], %w[main unit])
  end

  def test_stale_maps_branch_names_to_dirs
    assert_equal ['old'], Prefix.stale(%w[feature-x old], [], ['feature/x'])
  end

  def test_sweep_drops_stale_dirs_only
    Dir.mktmpdir do |dir|
      %w[main 7 unit 55].each { |name| FileUtils.mkdir_p(File.join(dir, name)) }
      Prefix.sweep({ 'REPO' => REPO }, dir, api)
      assert_equal %w[7 main unit], Dir.children(dir).sort
    end
  end
end
