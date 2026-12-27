require 'minitest/autorun'
require 'tmpdir'
require 'rr'
require 'make'
require_relative 'shields_helpers'

class MakeSvgTest < Minitest::Test
  include ShieldsHelpers

  URL = 'https://img.shields.io/static/v1?label=cukes&message=3%2F3&color=brightgreen&logo=cucumber'.freeze

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => 'cucumber', 'FILES' => '' }.merge(extra)
  end

  def svg_path(site)
    File.join(site, 'main', 'cukes', 'badge.svg')
  end

  def test_asks_shields_for_the_static_badge
    mock(Fetch).get(URL) { Reply.new('200', SVG) }
    Dir.mktmpdir { |site| Make.run(env, site: site) }
  end

  def test_specs_asks_shields_for_ruby_in_green
    mock(Fetch).get('https://img.shields.io/static/v1?label=specs&message=3%2F3&color=brightgreen&logo=ruby&logoColor=brightgreen') { Reply.new('200', '<svg aria-label="specs: 3/3"></svg>') }
    Dir.mktmpdir { |site| Make.run(env('LABEL' => 'specs', 'LOGO' => ''), site: site) }
  end

  def test_logo_svg_goes_to_shields_as_a_data_uri
    assert_equal 'data:image/svg+xml;base64,PHN2Zy8+', Make.shields_params(logoSvg: '<svg/>')[:logo]
  end

  def test_bee_goes_to_shields_as_one_base64_line
    uri = Make.shields_params(logoSvg: Logo.of('lint')[:logoSvg])[:logo]
    refute_includes uri, "\n"
    assert_includes uri.split(',', 2).last.unpack1('m0'), 'stroke="#4c1"'
  end

  def test_writes_svg_body_beside_badge_json
    stub_shields
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
      assert_equal SVG, File.read(svg_path(site))
    end
  end

  def test_not_200_fails_and_writes_no_svg
    stub_shields(Reply.new('404', SVG))
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io gave HTTP 404', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_no_answer_fails_and_writes_no_svg
    stub_shields(nil)
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io gave no answer', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_body_that_is_not_svg_fails
    stub_shields(Reply.new('200', 'cukes 3/3'))
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io svg lacks cukes or 3/3', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_svg_without_label_fails
    stub_shields(Reply.new('200', '<svg>3/3</svg>'))
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io svg lacks cukes or 3/3', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_svg_without_message_fails
    stub_shields(Reply.new('200', '<svg>cukes</svg>'))
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io svg lacks cukes or 3/3', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_svg_that_holds_the_message_inside_another_fails
    stub_shields(Reply.new('200', '<svg aria-label="cukes: 13/3"></svg>'))
    Dir.mktmpdir do |site|
      err = assert_raises(Make::Error) { Make.run(env, site: site) }
      assert_equal 'shields.io svg lacks cukes or 3/3', err.message
      refute File.exist?(svg_path(site))
    end
  end

  def test_message_with_ampersand_is_written
    stub_shields(Reply.new('200', '<svg aria-label="cukes: 5% &amp; &lt;6"></svg>'))
    Dir.mktmpdir do |site|
      Make.run(env('MESSAGE' => '5% & <6'), site: site)
      assert File.exist?(svg_path(site))
    end
  end
end
