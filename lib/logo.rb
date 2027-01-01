module Logo
  GREEN = '23D96C'.freeze

  BUG = [
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"##{GREEN}\" ",
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    '<path d="M12 20v-9"/>',
    '<path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/>',
    '<path d="M14.12 3.88 16 2"/>',
    '<path d="M21 21a4 4 0 0 0-3.81-4"/>',
    '<path d="M21 5a4 4 0 0 1-3.55 3.97"/>',
    '<path d="M22 13h-4"/>',
    '<path d="M3 21a4 4 0 0 1 3.81-4"/>',
    '<path d="M3 5a4 4 0 0 0 3.55 3.97"/>',
    '<path d="M6 13H2"/>',
    '<path d="m8 2 1.88 1.88"/>',
    '<path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/>',
    '</svg>'
  ].join.freeze

  PIE = [
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"##{GREEN}\" ",
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    '<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0',
    ' 0 0 1 1z"/>',
    '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>',
    '</svg>'
  ].join.freeze

  LABELS = {
    'specs' => { namedLogo: 'ruby', logoColor: GREEN },
    'lint' => { logoSvg: BUG },
    'coverage' => { logoSvg: PIE }
  }.freeze

  module_function

  def of(label)
    LABELS.fetch(label, {})
  end
end
