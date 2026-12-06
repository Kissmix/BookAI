/* Книжный ИИ — справочники: жанры, форматы, настроения, эпохи */
(function (BookAI) {
  'use strict';

  BookAI.genres = [
    { slug: 'fantastika', name: 'Фантастика', color: '#2F6F6A', main: true,
      description: 'Наука, космос, будущее и невероятные технологии.' },
    { slug: 'fentezi', name: 'Фэнтези', color: '#6B4FA0',
      description: 'Магия, вымышленные миры и герои, которые сражаются со злом.' },
    { slug: 'detektiv', name: 'Детектив', color: '#3A4A6B', main: true,
      description: 'Загадки, расследования и сыщики, которые всегда найдут разгадку.' },
    { slug: 'triller', name: 'Триллер', color: '#8C3B3B',
      description: 'Напряжённые истории, где опасность не отпускает до последней страницы.' },
    { slug: 'uzhasy', name: 'Ужасы', color: '#2B2B3A', main: true,
      description: 'Тёмные тайны, монстры и страх, который живёт рядом с нами.' },
    { slug: 'lyubovnyy-roman', name: 'Любовный роман', color: '#C25A7A', main: true,
      description: 'Истории о чувствах, встречах и испытаниях, которые проверяют любовь.' },
    { slug: 'priklyucheniya', name: 'Приключения', color: '#B5762A', main: true,
      description: 'Путешествия, опасности, клады и смелые герои.' },
    { slug: 'klassika', name: 'Классика', color: '#7A5C3E',
      description: 'Книги, которые проверены временем и которые читают во всём мире.' },
    { slug: 'sovremennaya-proza', name: 'Современная проза', color: '#4A7A8C',
      description: 'Жизнь сегодняшних людей: семья, выбор, поиск себя.' },
    { slug: 'antiutopiya', name: 'Антиутопия', color: '#55606B',
      description: 'Мрачные сценарии будущего, где общество лишилось свободы.' },
    { slug: 'kiberpank', name: 'Киберпанк', color: '#1F6F8B',
      description: 'Высокие технологии, хакеры и корпорации в мире будущего.' },
    { slug: 'mistika', name: 'Мистика', color: '#5B4B8A',
      description: 'Тайное, необъяснимое и то, что нельзя увидеть обычным взглядом.' },
    { slug: 'istoricheskiy', name: 'Исторический', color: '#8A6A3A',
      description: 'Далёкие эпохи, реальные события и люди, которые их пережили.' },
    { slug: 'yumor', name: 'Юмор', color: '#C89A2B',
      description: 'Смешные и ироничные истории, которые поднимают настроение.' },
    { slug: 'non-fikshn', name: 'Нон-фикшн', color: '#3F7A4D', main: true,
      description: 'Научпоп, психология, биографии и книги, которые учат.' },
    { slug: 'rasskazy', name: 'Рассказы', color: '#A0653A',
      description: 'Короткие истории, которые можно прочитать за один вечер.' }
  ];

  BookAI.formats = [
    { slug: 'roman', name: 'Роман' },
    { slug: 'povest', name: 'Повесть' },
    { slug: 'rasskaz', name: 'Рассказ' },
    { slug: 'sbornik', name: 'Сборник' }
  ];

  BookAI.moods = [
    { slug: 'legkoe', name: 'Лёгкое' },
    { slug: 'napryazhennoe', name: 'Напряжённое' },
    { slug: 'grustnoe', name: 'Грустное' },
    { slug: 'vdohnovlyayuschee', name: 'Вдохновляющее' }
  ];

  BookAI.eras = [
    { slug: 'klassika', name: 'Классика' },
    { slug: 'sovremennaya', name: 'Современная' }
  ];

  BookAI.genreBySlug = {};
  BookAI.genres.forEach(function (g) { BookAI.genreBySlug[g.slug] = g; });

  function nameOf(list, slug) {
    for (var i = 0; i < list.length; i++) if (list[i].slug === slug) return list[i].name;
    return '';
  }

  BookAI.genreName = function (slug) { return nameOf(BookAI.genres, slug); };
  BookAI.formatName = function (slug) { return nameOf(BookAI.formats, slug); };
  BookAI.moodName = function (slug) { return nameOf(BookAI.moods, slug); };
  BookAI.eraName = function (slug) { return nameOf(BookAI.eras, slug); };

  /* С какими жанрами сочетать на страницах жанров */
  BookAI.genreCombos = {
    'fantastika': ['detektiv', 'kiberpank', 'antiutopiya', 'priklyucheniya'],
    'detektiv': ['triller', 'fantastika', 'istoricheskiy', 'mistika'],
    'lyubovnyy-roman': ['istoricheskiy', 'yumor', 'fentezi', 'sovremennaya-proza'],
    'uzhasy': ['mistika', 'triller', 'detektiv', 'fentezi'],
    'priklyucheniya': ['fantastika', 'istoricheskiy', 'yumor', 'detektiv'],
    'non-fikshn': ['istoricheskiy', 'fantastika', 'detektiv', 'sovremennaya-proza']
  };
})(window.BookAI = window.BookAI || {});
