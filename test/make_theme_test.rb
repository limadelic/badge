require 'minitest/autorun'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class MakeThemeTest < Minitest::Test
  include ShieldsHelpers

  BLUE = 'https://img.shields.io/static/v1?label=cukes&message=3%2F3&color=blue&logo=cucumber'.freeze

  def setup
    stub_shields
  end

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => 'cucumber', 'FILES' => '' }.merge(extra)
  end

  def label_dir(site)
    File.join(site, 'main', 'cukes')
  end

  def drawn(theme)
    Badge.svg('cukes', '3/3', 'brightgreen', theme)
  end

  def test_writes_a_svg_per_theme
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
      %w[matrix classic pro].each do |theme|
        assert_equal drawn(theme), File.read(File.join(label_dir(site), "#{theme}.svg")), theme
      end
    end
  end

  def test_badge_svg_is_the_named_theme
    Dir.mktmpdir do |site|
      Make.run(env('THEME' => 'classic'), site: site)
      assert_equal drawn('classic'), File.read(File.join(label_dir(site), 'badge.svg'))
    end
  end

  def test_theme_defaults_to_matrix
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
      assert_equal drawn('matrix'), File.read(File.join(label_dir(site), 'badge.svg'))
    end
  end

  def test_unknown_theme_fails
    Dir.mktmpdir do |site|
      err = assert_raises(Draw::Error) { Make.run(env('THEME' => 'neon'), site: site) }
      assert_equal 'THEME must be matrix, classic or pro, not neon', err.message
    end
  end

  def test_blue_badge_goes_to_shields_and_writes_only_badge_svg
    mock(Fetch).get(BLUE) { Reply.new('200', SVG) }
    Dir.mktmpdir do |site|
      Make.run(env('COLOR' => 'blue'), site: site)
      assert_equal ['badge.json', 'badge.svg'], Dir.children(label_dir(site)).sort
    end
  end

  def test_green_cukes_makes_no_network_call
    dont_allow(Fetch).get
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
    end
  end

  def test_files_named_like_a_badge_svg_win_over_drawn
    %w[badge.svg matrix.svg classic.svg pro.svg].each do |name|
      Dir.mktmpdir do |dir|
        file = File.join(dir, name)
        File.write(file, '<svg/>')
        Make.run(env('FILES' => file), site: File.join(dir, 'site'))
        assert_equal '<svg/>', File.read(File.join(dir, 'site', 'main', 'cukes', name)), name
      end
    end
  end

  def test_files_named_like_a_badge_svg_win_over_shields
    %w[badge.svg matrix.svg classic.svg pro.svg].each do |name|
      mock(Fetch).get(BLUE) { Reply.new('200', SVG) }
      Dir.mktmpdir do |dir|
        file = File.join(dir, name)
        File.write(file, '<svg/>')
        Make.run(env('COLOR' => 'blue', 'FILES' => file), site: File.join(dir, 'site'))
        assert_equal '<svg/>', File.read(File.join(dir, 'site', 'main', 'cukes', name)), name
      end
    end
  end
end
