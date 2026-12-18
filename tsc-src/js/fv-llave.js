/* Llave de Formaci?n en vivo. El fallo siempre cierra la funci?n y no avisa al usuario. */
(function(){
  let verificadaPara = null;
  window.FV_PROBADOR = false;
  window.FV_LLAVE = {
    verificar: async function(user){
      window.FV_PROBADOR = false;
      verificadaPara = user?.uid || null;
      if (!user || !window.firebase?.firestore) return false;
      try {
        const doc = await firebase.firestore().collection('config').doc('fv_probadores').get();
        window.FV_PROBADOR = !!(doc.exists && Array.isArray(doc.data()?.uids) && doc.data().uids.includes(user.uid));
      } catch (_) { window.FV_PROBADOR = false; }
      return window.FV_PROBADOR;
    },
    uid: function(){ return verificadaPara; }
  };
})();
