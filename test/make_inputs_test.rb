require 'minitest/autorun'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class MakeInputsTest < Minitest::Test
  include ShieldsHelpers

  def setup
    stub_shields
  end

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'FILES' => '' }.merge(extra)
  end

  def test_missing_file_fails_before_writing
    Dir.mktmpdir do |dir|
      site = File.join(dir, 'site')
      error = assert_raises(Make::Error) { Make.run(env('FILES' => 'nope.json'), site: site) }
      assert_equal 'FILES has no such file: nope.json. Write it before this step.', error.message
      refute File.exist?(site)
    end
  end

  def test_empty_message_fails_without_shields
    Dir.mktmpdir do |site|
      error = assert_raises(Make::Error) { Make.run(env('MESSAGE' => ''), site: site) }
      assert_equal 'MESSAGE is empty. The report step before this one gave no message: read its error.', error.message
    end
  end

  def test_empty_color_fails_without_shields
    Dir.mktmpdir do |site|
      error = assert_raises(Make::Error) { Make.run(env('COLOR' => ''), site: site) }
      assert_equal 'COLOR is empty. The report step before this one gave no color: read its error.', error.message
    end
  end
end
