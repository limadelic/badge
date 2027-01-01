require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashHelpersTest < Minitest::Test
  def run_node(code)
    ThemesFlash.run({}, ['node', '-e', code])
  end

  def run_slow(code)
    ThemesFlash.run({}, ['node', '-e', code], 1)
  end

  def test_exit_code_is_told
    assert_match(/exit 3/, run_node('process.exit(3)').first)
  end

  def test_exit_code_is_not_ok
    assert_equal false, run_node('process.exit(3)').last
  end

  def test_thrown_error_is_told
    assert_match(/boom/, run_node("throw new Error('boom')").first)
  end

  def test_signal_is_told
    assert_match(/SIGKILL/, run_node("process.kill(process.pid, 'SIGKILL')").first)
  end

  def test_output_before_limit_is_told
    assert_match(/ready/, run_slow("console.log('ready'); setInterval(() => {}, 1000)").first)
  end

  def test_limit_is_told
    assert_match(/took over 1 s/, run_slow('setInterval(() => {}, 1000)').first)
  end

  def test_limit_is_not_ok
    assert_equal false, run_slow('setInterval(() => {}, 1000)').last
  end

  def test_success_returns_output_only
    assert_equal ["hi\n", true], run_node("console.log('hi')")
  end
end
