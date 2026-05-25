<?php
require_once 'config.php';
header('Content-Type: application/json');

$stmt = $pdo->query("SELECT * FROM places");
$places = $stmt->fetchAll();

echo json_encode($places);
?>
