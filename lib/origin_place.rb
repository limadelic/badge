module OriginPlace
  def place(path)
    path = path.delete_prefix('./')
    return if path.split('/').include?('..')
    return path if tracked?(path)

    tracked_tail(path) || unique_end(path)
  end

  def tracked_tail(path)
    parts = path.split('/')
    (1...parts.size).lazy.map { |i| parts[i..].join('/') }.find { |rel| tracked?(rel) }
  end

  def unique_end(path)
    ends = by_name.fetch(File.basename(path), []).select { |file| file.end_with?("/#{path}") }
    ends.first if ends.one?
  end

  def by_name
    @by_name ||= tracked.group_by { |file| File.basename(file) }
  end
end
