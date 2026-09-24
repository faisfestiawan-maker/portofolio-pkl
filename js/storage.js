const GURU_SESSION_KEY =
  "guru_session";


function saveGuruSession(
  data
) {

  sessionStorage.setItem(
    GURU_SESSION_KEY,
    JSON.stringify(
      data
    )
  );

}


function getGuruSession() {

  const raw =
    sessionStorage.getItem(
      GURU_SESSION_KEY
    );


  if (!raw) {

    return null;

  }


  try {

    return JSON.parse(
      raw
    );

  } catch (error) {

    sessionStorage.removeItem(
      GURU_SESSION_KEY
    );

    return null;

  }

}


function clearGuruSession() {

  sessionStorage.removeItem(
    GURU_SESSION_KEY
  );

}