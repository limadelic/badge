require 'minitest/autorun'
require 'origin'
require_relative 'origin_helpers'

class OriginContentsTest < Minitest::Test
  include OriginRepo

  def public_origin
    Origin.new('owner/repo', 'a' * 40, public: true)
  end

  def test_binary_is_not_text
    repo_with('a.bin' => "\xFF\xFE".b) do
      assert_equal({ 'note' => 'not text' }, public_origin.contents(['a.bin'])['a.bin'])
    end
  end

  def test_nul_is_not_text
    repo_with('a.txt' => "a\0b") do
      assert_equal({ 'note' => 'not text' }, public_origin.contents(['a.txt'])['a.txt'])
    end
  end

  def test_large_is_too_large
    repo_with('a.txt' => 'x' * ((64 * 1024) + 1)) do
      assert_equal({ 'note' => 'too large' }, public_origin.contents(['a.txt'])['a.txt'])
    end
  end

  def test_text_is_the_commit_not_the_folder
    repo_with('a.txt' => 'committed') do
      File.write('a.txt', 'changed')
      assert_equal({ 'text' => 'committed' }, public_origin.contents(['a.txt'])['a.txt'])
    end
  end

  def test_empty_file_is_empty_text
    repo_with('a.txt' => '', 'b.txt' => 'y') do
      assert_equal({ 'text' => '' }, public_origin.contents(['a.txt'])['a.txt'])
    end
  end

  def test_header_like_text_is_its_bytes
    body = "c0ffee blob 3\nabc\n"
    repo_with('a.txt' => body, 'b.txt' => 'y') do
      assert_equal({ 'text' => body }, public_origin.contents(['a.txt'])['a.txt'])
    end
  end

  def test_each_path_gets_its_own_text
    repo_with('a.txt' => 'one', 'b.txt' => 'two', 'c.txt' => "x\0") do
      found = public_origin.contents(['b.txt', 'c.txt', 'a.txt'])
      assert_equal({ 'text' => 'two' }, found['b.txt'])
      assert_equal({ 'note' => 'not text' }, found['c.txt'])
      assert_equal({ 'text' => 'one' }, found['a.txt'])
    end
  end

  def test_missing_path_is_missing
    repo_with('a.txt' => 'x') do
      assert_equal({ 'note' => 'missing' }, public_origin.contents(['nope.txt'])['nope.txt'])
    end
  end

  def test_path_with_newline_is_missing
    repo_with("a\nb.txt" => 'x') do
      assert_equal({ 'note' => 'missing' }, public_origin.contents(["a\nb.txt"])["a\nb.txt"])
    end
  end
end
