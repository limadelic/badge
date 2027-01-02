require 'minitest/autorun'
require 'origin'
require_relative 'origin_helpers'

class OriginPlaceTest < Minitest::Test
  include OriginRepo

  def test_place_is_the_path_when_tracked
    repo_with('a.rb' => 'x') do
      assert_equal 'a.rb', Origin.new('owner/repo', 'a' * 40).place('a.rb')
    end
  end

  def test_place_is_the_longest_tracked_tail
    repo_with('y/a.rb' => 'x', 'a.rb' => 'y') do
      assert_equal 'y/a.rb', Origin.new('owner/repo', 'a' * 40).place('x/y/a.rb')
    end
  end

  def test_place_is_the_one_file_below
    repo_with('code/a.rb' => 'x') do
      assert_equal 'code/a.rb', Origin.new('owner/repo', 'a' * 40).place('a.rb')
    end
  end

  def test_place_is_nil_when_two_files_are_below
    repo_with('code/a.rb' => 'x', 'lib/a.rb' => 'y') do
      assert_nil Origin.new('owner/repo', 'a' * 40).place('a.rb')
    end
  end

  def test_place_is_nil_when_not_there
    repo_with('a.rb' => 'x') do
      assert_nil Origin.new('owner/repo', 'a' * 40).place('nope.rb')
    end
  end

  def test_untracked_file_has_no_place
    repo_with('a.txt' => 'x') do
      File.write('b.txt', 'y')
      assert_nil Origin.new('owner/repo', 'a' * 40).place('b.txt')
    end
  end

  def test_dot_dot_has_no_place
    repo_with('a.txt' => 'x') do
      assert_nil Origin.new('owner/repo', 'a' * 40).place('../a.txt')
    end
  end

  def test_absolute_outside_has_no_place
    repo_with('a.txt' => 'x') do
      assert_nil Origin.new('owner/repo', 'a' * 40).place('/etc/passwd')
    end
  end

  def test_absolute_inside_is_the_repo_path
    repo_with('features/a.txt' => 'x') do
      assert_equal 'features/a.txt', Origin.new('owner/repo', 'a' * 40).place("#{Dir.pwd}/features/a.txt")
    end
  end

  def test_dot_slash_is_the_repo_path
    repo_with('features/a.txt' => 'x') do
      assert_equal 'features/a.txt', Origin.new('owner/repo', 'a' * 40).place('./features/a.txt')
    end
  end

  def test_relative_to_a_folder_is_the_repo_path
    repo_with('code/features/a.txt' => 'x') do
      Dir.chdir('code') do
        assert_equal 'code/features/a.txt', Origin.new('owner/repo', 'a' * 40).place('features/a.txt')
      end
    end
  end

  def test_dot_slash_below_a_folder_is_the_repo_path
    repo_with('code/features/support/x.rb' => 'x') do
      Dir.chdir('code') do
        assert_equal 'code/features/support/x.rb', Origin.new('owner/repo', 'a' * 40).place('./features/support/x.rb')
      end
    end
  end
end
