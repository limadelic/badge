require 'minitest/autorun'
require 'tmpdir'
require 'rr'
require 'make'
require_relative 'shields_helpers'

class MakeBadgeTest < Minitest::Test
  include ShieldsHelpers

  GOLDEN = File.read(File.join(__dir__, 'fixtures', 'badge', 'main-specs.svg'))
  FAILED = File.read(File.join(__dir__, 'fixtures', 'badge', 'specs-failed.svg'))
  SHIELDS = 'https://img.shields.io/static/v1?label=specs&message=%s&color=%s&logo=ruby&logoColor=23D96C'.freeze

  def env(extra = {})
    { 'LABEL' => 'specs', 'MESSAGE' => '6876/6876', 'COLOR' => '4b0', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'LABEL_COLOR' => '', 'LOGO_COLOR' => '23D96C', 'FILES' => '' }.merge(extra)
  end

  def test_specs_writes_the_fetched_badge_byte_for_byte
    mock(Fetch).get(format(SHIELDS, '6876%2F6876', '4b0')) { Reply.new('200', GOLDEN) }
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
      assert_equal GOLDEN, File.read(File.join(site, 'main', 'specs', 'badge.svg'))
    end
  end

  def test_green_is_not_drawn_and_writes_no_theme_files
    mock(Fetch).get(format(SHIELDS, '6876%2F6876', 'brightgreen')) { Reply.new('200', GOLDEN) }
    Dir.mktmpdir do |site|
      Make.run(env('COLOR' => 'brightgreen'), site: site)
      assert_equal %w[badge.json badge.svg], Dir.children(File.join(site, 'main', 'specs')).sort
    end
  end

  def test_red_asks_shields_for_red
    mock(Fetch).get(format(SHIELDS, '7376%2F7377', 'red')) { Reply.new('200', FAILED) }
    Dir.mktmpdir do |site|
      Make.run(env('MESSAGE' => '7376/7377', 'COLOR' => 'red'), site: site)
      assert_includes File.read(File.join(site, 'main', 'specs', 'badge.svg')), 'aria-label="specs: 7376/7377"'
    end
  end

  def test_no_answer_is_the_make_error
    mock(Fetch).get(format(SHIELDS, '6876%2F6876', '4b0')) { nil }
    Dir.mktmpdir do |site|
      error = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io gave no answer', error.message
    end
  end
end
