const { expireReservations } = require("../repositories/expiry.repository");

const startReservationExpiryJob = () => {
  let running = false;

  const run = async () => {
    if (running) return;

    running = true;

    try {
      const result = await expireReservations();

      if (Number(result.expired_count) > 0) {
        console.log(
          "Reservation expiry:",
          result
        );
      }
    } catch (error) {
      console.error(
        "Reservation expiry failed:",
        error.message
      );
    } finally {
      running = false;
    }
  };

  void run();

  const timer = setInterval(run, 30_000);

  return () => clearInterval(timer);
};

module.exports = {
  startReservationExpiryJob
};