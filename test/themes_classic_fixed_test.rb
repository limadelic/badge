require 'minitest/autorun'
require 'digest'

class ThemesClassicFixedTest < Minitest::Test
  DIR = File.expand_path('../lib/themes/stage/classic', __dir__)

  SUMS = {
    'bar.css' => '566f71d3c6c2f4a4839411c9821752d725a73c90121efacfe4a8aad5d34a3d40',
    'cards.css' => '93569387ba9c07c68fcc62ee75c576087c32c3061b7f6fe1ef7560905cb61546',
    'classic.css' => '18322afba2909426149206411903dc5e443b75637a01c7f4a300c1c1caedf32e',
    'light.css' => 'e27ee093a6ab03ae2586f4a84c488ff40a07899b31db2823b266f89eeca5b640',
    'red.css' => '44c988fbc77d33952eee2f7163f78d81a4663b1280b63770a4950b3dce0ef741',
    'sign.css' => '106297a13a92683fb808a7a96d01132668141eb08602830420dea7b1117cc7d2',
    'wall.js' => '0b2e3cf7182df1ecc9bec70251a55dfdc6b5089de45011d6634bf47492370471'
  }.freeze

  def test_the_classic_files_are_the_listed_ones
    files = Dir.children(DIR).select { |name| name.end_with?('.css') || name == 'wall.js' }.sort
    assert_equal SUMS.keys, files
  end

  def test_each_classic_file_keeps_its_sum
    SUMS.each { |name, sum| assert_equal sum, Digest::SHA256.file(File.join(DIR, name)).hexdigest, name }
  end
end
