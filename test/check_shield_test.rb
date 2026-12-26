require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckShieldTest < Minitest::Test
  include CheckHelpers

  def old
    "https://img.shields.io/endpoint?#{URI.encode_www_form('url' => BADGE, 'cacheSeconds' => 60)}"
  end

  def shield?(url)
    url.start_with?('https://img.shields.io/endpoint?')
  end

  def shields(asked)
    pictures = served
    lambda do |url|
      next pictures[url] unless shield?(url)

      asked << url
      next bad_status if asked.size == 1

      ok(url == old ? 'cukes' : 'cukes 3/3')
    end
  end

  def test_each_try_asks_shields_with_a_new_address
    asked = []
    assert_equal [0, []], run_with(base('TRIES' => '2'), routes, shields(asked))
    assert_equal 2, asked.uniq.size
  end

  def test_wrong_picture_at_every_try_still_fails
    json = JSON.generate(schemaVersion: 1, label: 'cukes', message: '91/91', color: 'brightgreen')
    pictures = served(BADGE => ok(json))
    asked = []
    http = lambda do |url|
      asked << url if shield?(url)
      pictures[url]
    end
    assert_equal [1, ["#{BADGE}: shield svg lacks 91/91"]], run_with(base('TRIES' => '3'), routes, http)
    assert_equal 3, asked.size
  end
end
