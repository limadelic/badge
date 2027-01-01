require 'minitest/autorun'
require 'open3'

class ThemesViceWallTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_the_vice_wall_places_the_signs_and_the_words
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'vice_wall_test.js'), STAGE)
    assert status.success?, out
  end

  def test_the_vice_head_sizes_the_band_and_the_verdict
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'vice_head_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_vice_picture_file_has_no_metadata
    assert_empty webp_chunks(File.join(STAGE, 'vice', 'planes.webp')) & ['EXIF', 'XMP ', 'ICCP']
  end

  def test_the_vice_picture_size
    data = File.binread(File.join(STAGE, 'vice', 'planes.webp'))
    width, height = data.byteslice(26, 4).unpack('v2').map { |n| n & 0x3fff }
    assert_equal [1468, 704], [width, height]
  end

  def webp_chunks(file)
    data = File.binread(file)
    assert_equal 'WEBP', data[8, 4]
    chunks = []
    at = 12
    while at + 8 <= data.bytesize
      size = data[at + 4, 4].unpack1('V')
      chunks << data[at, 4]
      at += 8 + size + (size % 2)
    end
    chunks
  end
end
