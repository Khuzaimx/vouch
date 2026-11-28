import { expect } from "chai";
import { ethers } from "hardhat";
import { VouchValidationRegistry, MockIdentity } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("VouchValidationRegistry Unit Tests", function () {
  let validationRegistry: VouchValidationRegistry;
  let identity: MockIdentity;
  let owner: HardhatEthersSigner;
  let worker: HardhatEthersSigner;
  let validator: HardhatEthersSigner;
  let other: HardhatEthersSigner;

  const agentId = 7n;
  const requestURI = "ipfs://req";
  const requestHash = ethers.keccak256(ethers.toUtf8Bytes("requestHash1"));
  const responseHash = ethers.keccak256(ethers.toUtf8Bytes("responseHash1"));

  beforeEach(async function () {
    [owner, worker, validator, other] = await ethers.getSigners();

    const MockIdentityFactory = await ethers.getContractFactory("MockIdentity");
    identity = (await MockIdentityFactory.deploy()) as MockIdentity;
    await identity.waitForDeployment();

    const VouchValidationRegistryFactory = await ethers.getContractFactory(
      "VouchValidationRegistry"
    );
    validationRegistry = (await VouchValidationRegistryFactory.deploy(
      await identity.getAddress()
    )) as VouchValidationRegistry;
    await validationRegistry.waitForDeployment();

    await identity.setAgent(agentId, worker.address, worker.address);
  });

  it("validationRequest records status and emits event", async function () {
    const tx = await validationRegistry
      .connect(worker)
      .validationRequest(validator.address, agentId, requestURI, requestHash);

    await expect(tx)
      .to.emit(validationRegistry, "ValidationRequest")
      .withArgs(validator.address, agentId, requestURI, requestHash);

    const status = await validationRegistry.getValidationStatus(requestHash);
    expect(status.validatorAddress).to.equal(validator.address);
    expect(status.agentId).to.equal(agentId);
    expect(status.response).to.equal(0);
    expect(status.responseHash).to.equal(ethers.ZeroHash);

    const agentReqs = await validationRegistry.getAgentValidations(agentId);
    expect(agentReqs).to.deep.equal([requestHash]);

    const valReqs = await validationRegistry.getValidatorRequests(validator.address);
    expect(valReqs).to.deep.equal([requestHash]);
  });

  it("validationResponse updates status and allows getSummary", async function () {
    await validationRegistry
      .connect(worker)
      .validationRequest(validator.address, agentId, requestURI, requestHash);

    // Non-validator cannot respond
    await expect(
      validationRegistry
        .connect(other)
        .validationResponse(requestHash, 95, "ipfs://res", responseHash, "vouch-v1")
    ).to.be.revertedWith("not validator");

    // Validator responds
    const tx = await validationRegistry
      .connect(validator)
      .validationResponse(requestHash, 95, "ipfs://res", responseHash, "vouch-v1");

    await expect(tx)
      .to.emit(validationRegistry, "ValidationResponse")
      .withArgs(
        validator.address,
        agentId,
        requestHash,
        95,
        "ipfs://res",
        responseHash,
        "vouch-v1"
      );

    const status = await validationRegistry.getValidationStatus(requestHash);
    expect(status.response).to.equal(95);
    expect(status.responseHash).to.equal(responseHash);
    expect(status.tag).to.equal("vouch-v1");

    // Test getSummary
    const summary = await validationRegistry.getSummary(
      agentId,
      [validator.address],
      "vouch-v1"
    );
    expect(summary.count).to.equal(1n);
    expect(summary.avgResponse).to.equal(95);
  });
});

