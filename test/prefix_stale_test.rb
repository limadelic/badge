require 'minitest/autorun'
require 'fileutils'
require 'rr'
require 'prefix'

class PrefixStaleTest < Minitest::Test
  REPO = 'limadelic/badge'.freeze

  def setup
    @api = Object.new
    stub(@api).call("repos/#{REPO}/pulls?state=open", '--paginate', '--jq', '.[].number') { "7\n" }
    stub(@api).call("repos/#{REPO}/branches", '--paginate', '--jq', '.[].name') { "main\nunit\n" }
    stub(Dir).children('store') { %w[main 7 unit 55] }
    stub(File).directory? { true }
    stub(FileUtils).rm_rf('store/55')
  end

  def test_stale_keeps_main_open_pulls_and_live_branches
    assert_equal ['55'], Prefix.stale(%w[55 7 main unit], %w[7], %w[main unit])
  end

  def test_stale_maps_branch_names_to_dirs
    assert_equal ['old'], Prefix.stale(%w[feature-x old], [], ['feature/x'])
  end

  def test_sweep_drops_stale_dirs_only
    Prefix.sweep({ 'REPO' => REPO }, 'store', @api)
    assert_received(FileUtils) { |files| files.rm_rf('store/55') }
  end
end
