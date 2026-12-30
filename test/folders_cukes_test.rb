require 'minitest/autorun'
require 'tmpdir'
require 'folders'

class FoldersCukesTest < Minitest::Test
  def page(messages)
    json = JSON.generate(messages).gsub('<') { '\x3C' }
    "<html><body><script>window.CUCUMBER_MESSAGES = #{json};</script></body></html>\n"
  end

  def feature(uri)
    { 'gherkinDocument' => { 'uri' => uri, 'feature' => {} } }
  end

  def attempt(id, uri, status, retried: false)
    [
      { 'pickle' => { 'id' => "p#{id}", 'uri' => uri } },
      { 'testCase' => { 'id' => "t#{id}", 'pickleId' => "p#{id}" } },
      { 'testCaseStarted' => { 'id' => id, 'testCaseId' => "t#{id}" } },
      { 'testStepFinished' => { 'testCaseStartedId' => id, 'testStepResult' => { 'status' => status } } },
      { 'testCaseFinished' => { 'testCaseStartedId' => id, 'willBeRetried' => retried } }
    ]
  end

  def folders(*messages)
    Folders::Cukes.folders(page(messages.flatten))
  end

  def test_passed_feature_is_green
    uri = 'features/cli/a.feature'
    assert_equal({ 'dirs' => ['cli'], 'red' => false }, folders(feature(uri), attempt('r1', uri, 'PASSED')).fetch(uri))
  end

  def test_failed_step_is_red
    uri = 'features/cli/a.feature'
    assert_equal({ 'dirs' => ['cli'], 'red' => true }, folders(feature(uri), attempt('r1', uri, 'FAILED')).fetch(uri))
  end

  def test_undefined_is_red
    uri = 'features/cli/a.feature'
    messages = [feature(uri), attempt('r1', uri, 'UNDEFINED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => true }, folders(messages).fetch(uri))
  end

  def test_failed_then_passed_on_retry_is_green
    uri = 'features/cli/a.feature'
    messages = [feature(uri), attempt('r1', uri, 'FAILED', retried: true), attempt('r2', uri, 'PASSED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => false }, folders(messages).fetch(uri))
  end

  def test_failed_twice_is_red
    uri = 'features/cli/a.feature'
    messages = [feature(uri), attempt('r1', uri, 'FAILED', retried: true), attempt('r2', uri, 'FAILED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => true }, folders(messages).fetch(uri))
  end

  def test_root_feature_has_no_dirs
    uri = 'features/x.feature'
    assert_equal({ 'dirs' => [], 'red' => false }, folders(feature(uri), attempt('r1', uri, 'PASSED')).fetch(uri))
  end

  def test_nested_feature_keeps_its_dirs_under_features
    a = 'features/cli/a.feature'
    b = 'features/cli/config/b.feature'
    data = folders(feature(a), feature(b))
    assert_equal [['cli'], %w[cli config]], [data.dig(a, 'dirs'), data.dig(b, 'dirs')]
  end

  def test_code_features_start_is_cut_at_features
    uri = 'code/features/cli/a.feature'
    assert_equal ['cli'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_no_features_dir_keeps_all_dirs
    uri = 'cli/a.feature'
    assert_equal ['cli'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_less_than_in_a_dir_name_is_read
    uri = 'features/a<b/x.feature'
    assert_equal ['a<b'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_real_backslash_x3c_in_a_dir_name_is_read
    uri = 'features/a\\x3C/x.feature'
    assert_equal ['a\\x3C'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_bad_messages_give_no_folders
    assert_nil Folders::Cukes.folders('<script>window.CUCUMBER_MESSAGES = [nope];</script>')
  end

  def test_bad_messages_leave_the_page_as_it_is
    html = "<html><body><script>window.CUCUMBER_MESSAGES = [nope];</script></body></html>\n"
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'report.html')
      File.write(path, html)
      Folders.cukes(path)
      assert_equal html, File.read(path)
    end
  end
end
