module Badge
  module Type
    INK = '#1E1B16'.freeze
    MONO = Hash.new(0.6).freeze
    SANS = Hash.new(0.556).merge(
      ' ' => 0.278, '/' => 0.278, 'c' => 0.5, 'i' => 0.222, 'k' => 0.5, 'l' => 0.222,
      's' => 0.5, 't' => 0.278
    ).freeze
    SERIF = Hash.new(0.58).merge(
      ' ' => 0.24, '/' => 0.4, 'c' => 0.46, 'e' => 0.48, 'g' => 0.5, 'i' => 0.29,
      'k' => 0.53, 'l' => 0.28, 'p' => 0.57, 's' => 0.42, 't' => 0.34
    ).freeze

    MATRIX_CSS = '.word,.value{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px}'.freeze
    CLASSIC_CSS = '.word,.value{font-family:Charter,"Iowan Old Style",Georgia,serif;font-size:13px}'.freeze
    PRO_CSS = '.word,.value{font-family:-apple-system,"Segoe UI",Roboto,sans-serif;font-size:12px}' \
              '.word{font-weight:400}.value{font-weight:600}'.freeze
  end
end
