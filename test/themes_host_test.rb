require 'minitest/autorun'
require 'open3'

class ThemesHostTest < Minitest::Test
  HOST = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared', 'host.js')
  SCRIPT = File.join(__dir__, 'stage', 'host.js')

  def test_host_mounts_and_switches_in_node
    out, status = node(SCRIPT, HOST)
    assert status.success?, out
  end

  def node(*)
    Open3.capture2e('node', *)
  rescue SystemCallError
    flunk 'node is not installed'
  end
end
