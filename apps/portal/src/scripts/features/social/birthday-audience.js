  function birthdayPeopleOn(dateISO = ENV.businessDate, viewer = currentUser()) {
    const mmdd = String(dateISO).slice(5);
    return (db?.people || []).filter(p => {
      const b = (p.birthday || p.birthdate || '').slice(-5);
      if (!b || b !== mmdd) return false;
      const vis = p.birthdayVisibility || (p.showBirthday === false ? 'hidden' : 'public');
      if (vis === 'public') return true;
      if (viewer && p.id === viewer.id) return true;
      return false;
    });
  }

  function weekBirthdays(u = currentUser()) {
    return db.people.filter(p=>p.birthday&&p.birthday>='11-02'&&p.birthday<='11-08'&&(p.birthdayVisibility==='public'||p.id===u?.id)).sort((a,b)=>a.birthday.localeCompare(b.birthday));
  }

