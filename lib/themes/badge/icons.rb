module Badge
  module Icons
    RUBY = [
      '<path fill="%<ink>s" d="M20.156.083c3.033.525 3.893 2.598 3.829 4.77L24 4.822 22.635 22.71 4.89 23.926h.016',
      'C3.433 23.864.15 23.729 0 19.139l1.645-3 2.819 6.586.503 1.172 2.805-9.144-.03.007.016-.03 9.255 2.956',
      '-1.396-5.431-.99-3.9 8.82-.569-.615-.51L16.5 2.114 20.159.073l-.003.01zM0 19.089zM5.13 5.073',
      'c3.561-3.533 8.157-5.621 9.922-3.84 1.762 1.777-.105 6.105-3.673 9.636-3.563 3.532-8.103 5.734-9.864 3.957',
      '-1.766-1.777.045-6.217 3.612-9.75l.003-.003z"/>'
    ].join.freeze

    BY_LABEL = {
      'cukes' => ['0 0 14 14', [
        '<path d="M3.9 10.1 10.1 3.9" stroke="%<ink>s" stroke-width="5.4" stroke-linecap="round"/>',
        '<path d="M4.6 9.4h.01M7 7h.01M9.4 4.6h.01" stroke="%<ground>s" stroke-width="1.4" stroke-linecap="round"/>'
      ].join],
      'lint' => ['0 0 14 14', [
        '<g fill="%<ink>s"><ellipse cx="7" cy="9" rx="5" ry="3.4"/>',
        '<ellipse cx="5.2" cy="3.6" rx="1.7" ry="2.6" transform="rotate(-20 5.2 3.6)"/>',
        '<ellipse cx="8.8" cy="3.6" rx="1.7" ry="2.6" transform="rotate(20 8.8 3.6)"/></g>',
        '<path d="M5.6 5.5v7M8.4 5.5v7" stroke="%<ground>s" stroke-width="1.3"/>'
      ].join],
      'specs' => ['0 0 24 24', RUBY],
      'coverage' => ['0 0 14 14', [
        '<path d="M7 7V1A6 6 0 1 1 1.8 10Z" fill="%<ink>s"/>',
        '<path d="M2.37 9.68A5.35 5.35 0 0 1 7 1.65" fill="none" stroke="%<ink>s" stroke-width="1.3"/>'
      ].join]
    }.freeze
  end
end
