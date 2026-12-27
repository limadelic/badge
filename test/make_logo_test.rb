require 'minitest/autorun'
require 'tmpdir'
require 'json'
require 'make'
require_relative 'shields_helpers'

class MakeLogoTest < Minitest::Test
  include ShieldsHelpers

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'FILES' => '' }.merge(extra)
  end

  def badge_json(site, label)
    JSON.parse(File.read(File.join(site, 'main', label, 'badge.json')))
  end

  def test_specs_logo_is_ruby_in_green
    stub_shields(Reply.new('200', '<svg aria-label="specs: 3/3"></svg>'))
    Dir.mktmpdir do |site|
      Make.run(env('LABEL' => 'specs'), site: site)
      json = badge_json(site, 'specs')
      assert_equal 'ruby', json['namedLogo']
      assert_equal 'brightgreen', json['logoColor']
    end
  end

  def test_lint_logo_is_the_bee_svg
    stub_shields(Reply.new('200', '<svg aria-label="lint: 3/3"></svg>'))
    Dir.mktmpdir do |site|
      Make.run(env('LABEL' => 'lint'), site: site)
      json = badge_json(site, 'lint')
      assert json['logoSvg'].start_with?('data:image/svg+xml;base64,')
      refute json.key?('namedLogo')
    end
  end
end
