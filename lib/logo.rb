module Logo
  GREEN = '23D96C'.freeze

  BEE = [
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"##{GREEN}\" ",
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    '<ellipse cx="11" cy="14" rx="6.5" ry="5"/><path d="M8 9.5v9M12 9.5v9M15.5 10.5 18 5.5M18.5 11 21 6.5"/>',
    '<ellipse cx="8" cy="6.5" rx="2.5" ry="2.5"/><ellipse cx="13" cy="6.5" rx="2.5" ry="2.5"/></svg>'
  ].join.freeze

  PIE = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14">',
    "<path d=\"M7 7V1A6 6 0 1 1 1.8 10Z\" fill=\"##{GREEN}\"/>",
    "<path d=\"M2.37 9.68A5.35 5.35 0 0 1 7 1.65\" fill=\"none\" stroke=\"##{GREEN}\" stroke-width=\"1.3\"/></svg>"
  ].join.freeze

  LABELS = {
    'specs' => { namedLogo: 'ruby', logoColor: GREEN },
    'lint' => { logoSvg: BEE },
    'coverage' => { logoSvg: PIE }
  }.freeze

  module_function

  def of(label)
    LABELS.fetch(label, {})
  end
end
