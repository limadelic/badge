module Badge
  module Type
    INK = '#1E1B16'.freeze
    MONO = Hash.new(0.6).freeze
    SERIF = Hash.new(0.58).merge(
      ' ' => 0.24, '/' => 0.4, 'c' => 0.46, 'e' => 0.48, 'g' => 0.5, 'i' => 0.29,
      'k' => 0.53, 'l' => 0.28, 'p' => 0.57, 's' => 0.42, 't' => 0.34
    ).freeze

    MATRIX_CSS = '.word,.value{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px}'.freeze
    CLASSIC_CSS = '.word,.value{font-family:Charter,"Iowan Old Style",Georgia,serif;font-size:13px}'.freeze
  end
end
