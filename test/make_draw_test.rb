require 'minitest/autorun'
require 'tmpdir'
require 'rr'
require 'make'
require_relative 'shields_helpers'

class MakeDrawTest < Minitest::Test
  include ShieldsHelpers

  def setup
    stub_shields
  end

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'REPO' => 'limadelic/badge', 'LOGO' => '', 'LABEL_COLOR' => '',
      'LOGO_COLOR' => '', 'THEME' => 'matrix', 'FILES' => '', 'LINK' => '' }.merge(extra)
  end

  def svgs(site, label)
    Dir.glob(File.join(site, 'main', label, '*.svg')).map { |file| File.basename(file) }.sort
  end

  def test_lint_with_no_logo_is_drawn
    dont_allow(Fetch).get
    Dir.mktmpdir do |site|
      Make.run(env('LABEL' => 'lint', 'MESSAGE' => '0'), site: site)
      assert_equal %w[badge.svg classic.svg matrix.svg pro.svg], svgs(site, 'lint')
    end
  end

  def test_coverage_with_no_logo_is_drawn
    dont_allow(Fetch).get
    Dir.mktmpdir do |site|
      Make.run(env('LABEL' => 'coverage', 'MESSAGE' => '99.4%'), site: site)
      assert_equal %w[badge.svg classic.svg matrix.svg pro.svg], svgs(site, 'coverage')
    end
  end

  def test_cukes_with_no_logo_is_drawn
    dont_allow(Fetch).get
    Dir.mktmpdir do |site|
      Make.run(env, site: site)
      assert_equal %w[badge.svg classic.svg matrix.svg pro.svg], svgs(site, 'cukes')
    end
  end

  def test_specs_with_its_default_logo_color_is_drawn
    dont_allow(Fetch).get
    Dir.mktmpdir do |site|
      Make.run(env('LABEL' => 'specs', 'LOGO_COLOR' => '23D96C'), site: site)
      assert_equal %w[badge.svg classic.svg matrix.svg pro.svg], svgs(site, 'specs')
    end
  end

  def test_specs_with_logo_color_ff0000_goes_to_shields
    url = 'https://img.shields.io/static/v1?label=specs&message=3%2F3&color=brightgreen&logo=ruby&logoColor=ff0000'
    mock(Fetch).get(url) { Reply.new('200', '<svg aria-label="specs: 3/3"></svg>') }
    Dir.mktmpdir { |site| Make.run(env('LABEL' => 'specs', 'LOGO_COLOR' => 'ff0000'), site: site) }
  end

  def test_cukes_with_another_logo_goes_to_shields
    mock(Fetch).get('https://img.shields.io/static/v1?label=cukes&message=3%2F3&color=brightgreen&logo=ruby') do
      Reply.new('200', SVG)
    end
    Dir.mktmpdir { |site| Make.run(env('LOGO' => 'ruby'), site: site) }
  end
end
