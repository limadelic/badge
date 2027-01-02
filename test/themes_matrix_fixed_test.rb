require 'minitest/autorun'
require 'digest'

class ThemesMatrixFixedTest < Minitest::Test
  DIR = File.expand_path('../lib/themes/stage/matrix', __dir__)

  SUMS = {
    'cuke.css' => '785ab4612e6cc0908a7e90f34cc88bd3e8a5c51070893bae0be8cd4ffdaad5e3',
    'cukes.css' => 'f2249a4d7e1770e8f37ba891bc25b37686384b74333b4393cbfa8befcaafa8ec',
    'matrix.css' => '763111873337c05e3703925ac996e5ad6b45b34f3b0d9df5d9e090ec7dbcb873',
    'syntax.css' => 'dcdc27c16b31850bf5c7a621f62ebd031556ee79c11a556718f5e15133691060',
    'wall.css' => 'b302154be4a057f9770a5a1da470dcde428b5b23695d865310fad573be8a6881',
    'wall.js' => '755591e12fced1dbc07f62fcd96efe43048e8a65121c6affaaabc82d31b8d355',
    'wall.webp' => '776571f7c0d927e2cde02f86ec6bb5cb6b31d921aa2dec9c46993901dc08735d'
  }.freeze

  def test_each_matrix_file_keeps_its_sum
    SUMS.each { |name, sum| assert_equal sum, Digest::SHA256.file(File.join(DIR, name)).hexdigest, name }
  end
end
