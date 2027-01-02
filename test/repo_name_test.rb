require 'minitest/autorun'
require 'repo_name'

class RepoNameTest < Minitest::Test
  def link(repo, source = nil)
    RepoName.link({ 'repo' => repo, 'source' => source })
  end

  def test_a_break_opportunity_follows_each_of_the_four_signs
    assert_equal '<span class="project"><span>a-<wbr>b_<wbr>c.<wbr>d</span></span>', link('limadelic/a-b_c.d')
  end

  def test_no_break_after_other_characters
    assert_equal '<span class="project"><span>abc</span></span>', link('limadelic/abc')
  end

  def test_the_name_with_its_wbr_stands_in_one_box_inside_the_project
    assert_equal '<span class="project"><span>a-<wbr>b</span></span>', link('limadelic/a-b')
  end

  def test_the_text_is_the_same_without_the_tags
    assert_equal 'a-b_c.d', link('limadelic/a-b_c.d').gsub(/<[^>]*>/, '')
  end

  def test_a_source_makes_the_link
    assert_equal '<a class="project" href="https://x.y/a-b"><span>a-<wbr>b</span></a>', link('limadelic/a-b', 'https://x.y/a-b')
  end

  def test_the_name_is_escaped
    assert_equal '<span class="project"><span>&lt;b&gt;</span></span>', link('limadelic/<b>')
  end

  def test_a_name_of_25_letters_gets_the_long_class
    name = 'abcdefghijklmnopqrstuvwxy'
    assert_equal %(<span class="project long"><span>#{name}</span></span>), link("limadelic/#{name}")
  end

  def test_a_name_of_24_letters_keeps_the_short_class
    name = 'abcdefghijklmnopqrstuvwx'
    assert_equal %(<span class="project"><span>#{name}</span></span>), link("limadelic/#{name}")
  end

  def test_no_repo_means_no_link
    assert_equal '', link('')
  end
end
