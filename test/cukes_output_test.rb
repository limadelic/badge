require 'minitest/autorun'
require 'open3'
require 'cukes_report'
require_relative 'cukes_report_helpers'

class CukesOutputTest < Minitest::Test
  include CukesMessages

  def test_text_attachment_is_the_step_output
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('text/plain', 'attached output text')
    assert_equal 'attached output text', leaf(report(messages))['steps'][0]['output']
  end

  def test_output_is_text_not_html
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('text/plain', '<b>attached</b> output')
    assert_equal '<b>attached</b> output', leaf(report(messages))['steps'][0]['output']
  end

  def test_other_attachment_is_only_its_media_type
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('image/png', 'iVBORw0KGgo')
    step = leaf(report(messages))['steps'][0]
    assert_equal ['image/png'], step['attached']
    refute step.key?('output')
    refute_includes step.to_s, 'iVBORw0KGgo'
  end

  def test_base64_text_is_decoded_and_utf8_kept
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('text/plain', ['héllo ✓'].pack('m0'), 'BASE64')
    assert_equal 'héllo ✓', leaf(report(messages))['steps'][0]['output']
  end

  def test_invalid_bytes_do_not_break_the_build
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('text/plain', ["\xFF\xFE".b].pack('m0'), 'BASE64')
    assert_equal "\uFFFD\uFFFD", leaf(report(messages))['steps'][0]['output']
  end

  def test_color_codes_are_taken_out_of_the_output
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages << attached('text/plain', "\e[31mred\e[0m plain")
    assert_equal 'red plain', leaf(report(messages))['steps'][0]['output']
  end

  def attached(media, body, encoding = 'IDENTITY')
    attachment = { 'testCaseStartedId' => 'rlogs in0', 'testStepId' => 't0', 'mediaType' => media, 'body' => body,
                   'contentEncoding' => encoding }
    { 'attachment' => attachment }
  end
end

class CukesOutputStageTest < Minitest::Test
  def test_step_output_is_text_in_node
    shared = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'output_test.js'), shared)
    assert status.success?, out
  end

  def test_rule_background_shows_once_in_node
    shared = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'rule_background_test.js'), shared)
    assert status.success?, out
  end
end
