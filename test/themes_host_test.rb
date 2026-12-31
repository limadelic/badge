require 'minitest/autorun'

class ThemesHostTest < Minitest::Test
  HOST = File.read(File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared', 'host.js'), encoding: 'UTF-8')

  def test_host_keeps_the_themes_namespace
    assert_includes HOST, 'window.THEMES = window.THEMES || {};'
  end

  def test_host_registers_each_theme_with_mount_and_unmount
    assert_includes HOST, 'mount: (root, run, page) => mount(name, root, run, page),'
    assert_includes HOST, 'unmount: () => unmount(name)'
  end

  def test_host_exposes_the_part_hook
    assert_includes HOST, 'window.themePart = function (names, part, page) {'
  end
end
