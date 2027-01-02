require 'minitest/autorun'
require 'rr'
require 'fetch'
require_relative 'shields_helpers'

class FetchTest < Minitest::Test
  include ShieldsHelpers

  URL = 'https://img.shields.io/static/v1?label=a&message=b'.freeze
  NO_PAUSE = [0, 0].freeze

  def answers(*list)
    left = list.dup
    calls = []
    stub(Net::HTTP).start do
      calls << :call
      item = left.size > 1 ? left.shift : left.first
      raise item if item.is_a?(Class)

      item
    end
    calls
  end

  def test_no_answer_then_good
    calls = answers(Net::ReadTimeout, Reply.new('200', 'ok'))
    assert_equal '200', Fetch.get(URL, NO_PAUSE).code
    assert_equal 2, calls.size
  end

  def test_429_then_good
    calls = answers(Reply.new('429', ''), Reply.new('200', 'ok'))
    assert_equal '200', Fetch.get(URL, NO_PAUSE).code
    assert_equal 2, calls.size
  end

  def test_503_three_times_is_the_last_answer
    calls = answers(Reply.new('503', ''))
    assert_equal '503', Fetch.get(URL, NO_PAUSE).code
    assert_equal 3, calls.size
  end

  def test_404_is_one_call
    calls = answers(Reply.new('404', ''))
    assert_equal '404', Fetch.get(URL, NO_PAUSE).code
    assert_equal 1, calls.size
  end

  def test_no_answer_three_times_is_nil
    calls = answers(Net::ReadTimeout)
    assert_nil Fetch.get(URL, NO_PAUSE)
    assert_equal 3, calls.size
  end
end
